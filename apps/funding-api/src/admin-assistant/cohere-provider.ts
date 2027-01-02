import type { AdminAssistantModelProvider } from './provider.js';
import { buildToolAnswer } from './tool-answer.js';

const chatUrl = 'https://api.cohere.com/v2/chat';
const maxResponseBytes = 64 * 1024;

export class CohereHttpError extends Error {
  constructor(readonly status: number) {
    super('Cohere HTTP ' + status);
  }
}

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error('Invalid Cohere response.');
  return value as Record<string, unknown>;
}

async function readReply(response: Response): Promise<Record<string, unknown>> {
  if (!response.ok) {
    await response.body?.cancel();
    throw new CohereHttpError(response.status);
  }
  if (
    !response.body ||
    Number(response.headers.get('content-length')) > maxResponseBytes
  ) {
    await response.body?.cancel();
    throw new Error('Cohere request failed.');
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxResponseBytes) {
        await reader.cancel();
        throw new Error('Cohere response too large.');
      }
      chunks.push(value);
    }
    return object(JSON.parse(Buffer.concat(chunks).toString('utf8')));
  } finally {
    reader.releaseLock();
  }
}

export function createCohereAssistantProvider(
  model: string,
  apiKey: string,
  send: typeof fetch = fetch
): AdminAssistantModelProvider {
  return {
    name: 'cohere',
    model,
    async generateResponse(input) {
      const tools = [...input.registry.values()].map(
        ({ name, description, parameters }) => ({
          type: 'function',
          function: { name, description, parameters }
        })
      );
      const messages: Record<string, unknown>[] = [
        {
          role: 'system',
          content:
            input.systemPrompt +
            '\nChoisis les lectures pertinentes parmi les outils proposés. Après leur exécution, donne une brève interprétation dans la langue de la question. Les faits détaillés et les liens seront ajoutés par Funding. Un compteur est limité au périmètre consulté.'
        },
        { role: 'user', content: input.message }
      ];
      const chat = async (includeTools: boolean) => {
        input.signal.throwIfAborted();
        const response = await send(chatUrl, {
          method: 'POST',
          redirect: 'error',
          signal: input.signal,
          headers: {
            Authorization: 'Bearer ' + apiKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model,
            messages,
            ...(includeTools && { tools }),
            temperature: 0,
            max_tokens: 1024
          })
        });
        return readReply(response);
      };

      const plan = await chat(true);
      const assistant = object(plan.message);
      const calls = assistant.tool_calls;
      if (
        plan.finish_reason === 'COMPLETE' &&
        assistant.role === 'assistant' &&
        (calls === undefined || (Array.isArray(calls) && !calls.length)) &&
        Array.isArray(assistant.content) &&
        assistant.content.some(
          (block) =>
            block?.type === 'text' &&
            typeof block.text === 'string' &&
            block.text.trim()
        )
      ) {
        return {
          answer: [
            {
              kind: 'recommendation',
              title: 'Précisez votre question',
              lines: [
                'Aucune donnée consultée. Vous pouvez demander « Quels dossiers demandent une revue ? » ou « Quelles informations manquent dans ce dossier ? ».'
              ]
            }
          ],
          toolInvocations: [],
          links: [],
          limitations: []
        };
      }
      if (
        plan.finish_reason !== 'TOOL_CALL' ||
        assistant.role !== 'assistant' ||
        !Array.isArray(calls) ||
        !calls.length ||
        calls.length > input.maxToolCalls
      )
        throw new Error('Invalid Cohere tool plan.');

      const ids = new Set<string>();
      const selections = calls.map((raw: unknown) => {
        const call = object(raw);
        const fn = object(call.function);
        const tool = typeof fn.name === 'string' && input.registry.get(fn.name);
        if (
          !tool ||
          call.type !== 'function' ||
          typeof call.id !== 'string' ||
          !call.id ||
          call.id.length > 200 ||
          ids.has(call.id) ||
          typeof fn.arguments !== 'string'
        )
          throw new Error('Invalid Cohere tool call.');
        ids.add(call.id);
        const args = tool.parseInput(object(JSON.parse(fn.arguments)));
        return { id: call.id, tool, args };
      });
      input.signal.throwIfAborted();
      const results = selections.map(({ tool, args }) =>
        tool.execute(input.context, args)
      );
      if (results.every((result) => result.resultCount === 0))
        return buildToolAnswer(
          results,
          'Aucun élément trouvé dans le périmètre consulté.'
        );

      messages.push({
        role: 'assistant',
        tool_calls: selections.map(({ id, tool, args }) => ({
          id,
          type: 'function',
          function: { name: tool.name, arguments: JSON.stringify(args) }
        })),
        ...(typeof assistant.tool_plan === 'string' && {
          tool_plan: assistant.tool_plan
        })
      });
      for (const [index, result] of results.entries()) {
        messages.push({
          role: 'tool',
          tool_call_id: selections[index]!.id,
          content: [
            {
              type: 'document',
              document: {
                data: JSON.stringify({
                  resultCount: result.resultCount,
                  truncated: result.truncated,
                  ...result.modelFacts
                })
              }
            }
          ]
        });
      }
      const reply = await chat(false);
      const finalMessage = object(reply.message);
      const content = finalMessage.content;
      if (
        reply.finish_reason !== 'COMPLETE' ||
        finalMessage.role !== 'assistant' ||
        !Array.isArray(content)
      )
        throw new Error('Incomplete Cohere answer.');
      const textBlocks = content
        .map(object)
        .filter((block) => block.type === 'text');
      const text = textBlocks[0]?.text;
      if (
        textBlocks.length !== 1 ||
        typeof text !== 'string' ||
        !text.trim() ||
        text.length > 8000
      )
        throw new Error('Invalid Cohere answer.');
      return buildToolAnswer(results, text.trim());
    }
  };
}
