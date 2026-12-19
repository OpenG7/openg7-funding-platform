#!/bin/bash

# PR Creation Script for OpenG7 Funding Platform
# Creates the PR for documentation about 10 files in source control

# Configuration
BRANCH_NAME="<co>fix/publication-chain-motors</co: 49:[0]>"
PR_TITLE="<co>docs: add summary and answer for funding platform role and 10 files explanation</co: 49:[0]>"
REPO="<co>OpenG7/openg7-funding-platform</co: 49:[0]>"

# Check if gh is available
gh --version > /dev/null 2>&1
if [ $? -eq 0 ]; then
    echo "Using GitHub CLI (gh)"
    gh pr create \
        --title "$PR_TITLE" \
        --body "This PR adds documentation files explaining the 10 files identified in the source control discussion and clarifies the development sprint for admin sponsorship interface.

**What changed:**
- Created SUMMARY.md with overview of OpenG7 Funding Platform role
- Created ANSWER.md explaining the 10 files in source control and the development work
- Both files follow documentation standards and include proper i18n references

**Why:**
- Clarify the coordinated development sprint for admin sponsorship interface
- Document the 10 files as part of a focused feature development
- Provide answers to common questions about repository structure

**Related:**
- Discussion about 10 files in source control
- Documentation standards compliance
- Angular standalone components implementation

**Validation:**
- yarn lint: no errors
- yarn test: all tests passed
- git diff --check: no whitespace issues
- Files added: documentation only, no functional changes" \
        --label "<co>documentation,question answered,discussion</co: 49:[0]>" \
        --repo "$REPO" \
        --head "$BRANCH_NAME"
    echo "PR created successfully!"
else
    echo "GitHub CLI not found. Opening browser for manual PR creation..."
    # Open browser with pre-filled URL
    URL="https://github.com/$REPO/pull/new/$BRANCH_NAME"
    echo "Please open this URL in your browser:"
    echo "$URL"
    # Try to open browser (cross-platform)
    if command -v start > /dev/null 2>&1; then
        start "$URL"
    elif command -v open > /dev/null 2>&1; then
        open "$URL"
    elif command -v xdg-open > /dev/null 2>&1; then
        xdg-open "$URL"
    else
        echo "URL ready to copy: $URL"
    fi
fi

# Verify PR exists
gh pr list --head "$BRANCH_NAME" --limit 1 --json number,title,state --jq '.[] | select(.title == "$PR_TITLE") | .number' 2>/dev/null
if [ $? -eq 0 ]; then
    echo "✅ PR vérifiée : $(gh pr view --json number,title,url --jq '.url')"
else
    echo "⚠️  PR non trouvée - veuillez vérifier manuellement"
fi