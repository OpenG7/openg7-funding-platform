#!/usr/bin/env bash
# Data-only receipts: bind a verified checkout to exact application/worker images.
deployment_image_id() {
  local image_id
  image_id="$(docker image inspect --format '{{.Id}}' "$1")" || return 1
  [[ "${image_id}" =~ ^sha256:[0-9a-f]{64}$ ]] || return 1
  printf '%s' "${image_id}"
}

read_deployment_revision() {
  local revision web api operations extra
  SNAPSHOT_REVISION=""
  [[ -f "$1" ]] || return 1
  # Never source receipt files as shell code.
  read -r revision web api operations extra < "$1" || return 1
  [[ "${revision}" =~ ^[0-9a-f]{40}$ && -z "${extra}" ]] || return 1
  [[ "${web}" == "$2" && "${api}" == "$3" && "${operations}" == "$4" ]] || return 1
  SNAPSHOT_REVISION="${revision}"
}

write_deployment_revision() {
  local receipt="$1" revision="$2" web api operations=none
  [[ "${revision}" =~ ^[0-9a-f]{40}$ ]] || return 1
  web="$(deployment_image_id "$3")" || return 1
  api="$(deployment_image_id "$4")" || return 1
  if [[ -n "$5" ]]; then operations="$(deployment_image_id "$5")" || return 1; fi
  (umask 077; printf '%s %s %s %s\n' "${revision}" "${web}" "${api}" "${operations}" > "${receipt}.tmp") || return 1
  mv "${receipt}.tmp" "${receipt}"
}

# The saved worker can differ from the active one, notably on a delivery retry.
read_rollback_snapshot() {
  local state
  state="$(cat backups/deployment-rollback.env)" || return 1
  case "$state" in
    ROLLBACK_OPERATIONS_ENABLED=true)
      snapshot_worker="$(deployment_image_id "$ROLLBACK_OPERATIONS_IMAGE")" || return 1 ;;
    ROLLBACK_OPERATIONS_ENABLED=false) snapshot_worker=none ;;
    *) return 1 ;;
  esac
  snapshot_web="$(deployment_image_id "$ROLLBACK_WEB_IMAGE")" || return 1
  snapshot_api="$(deployment_image_id "$ROLLBACK_API_IMAGE")" || return 1
  read_deployment_revision backups/deployment-rollback.revision "$snapshot_web" "$snapshot_api" "$snapshot_worker"
}

# Only the serialized GHCR delivery owns these SHA tags on this host.
prune_delivery_images() {
  local current="$1" previous="$2" prefix=ghcr.io/openg7/openg7-funding-platform
  local web api worker=none snapshot_web snapshot_api snapshot_worker
  local inventory repo tag id users count=0
  [[ "${WEB_IMAGE:-}" == "$prefix-web:$current" && "${API_IMAGE:-}" == "$prefix-api:$current" ]] || return 0
  web="$(deployment_image_id "$WEB_IMAGE")" || return 1
  api="$(deployment_image_id "$API_IMAGE")" || return 1
  if [[ "${FUNDING_OPERATIONS_WATCHER_ENABLED:-false}" == true ]]; then worker="$api"; fi
  read_deployment_revision backups/deployment-current.revision "$web" "$api" "$worker" || return 1
  [[ "$SNAPSHOT_REVISION" == "$current" ]] || return 1
  read_rollback_snapshot || return 1
  [[ "$SNAPSHOT_REVISION" == "$previous" ]] || return 1

  inventory="$(docker image ls --no-trunc --format '{{.Repository}} {{.Tag}} {{.ID}}' \
    --filter "reference=$prefix-web:*" --filter "reference=$prefix-api:*")" || return 1
  while read -r repo tag id; do
    [[ "$repo" == "$prefix-web" || "$repo" == "$prefix-api" ]] || continue
    [[ "$tag" =~ ^[0-9a-f]{40}$ && "$id" =~ ^sha256:[0-9a-f]{64}$ ]] || continue
    [[ "$tag" != "$current" && "$tag" != "$previous" ]] || continue
    case "$id" in "$web"|"$api"|"$snapshot_web"|"$snapshot_api"|"$snapshot_worker") continue ;; esac
    users="$(docker ps -aq --filter "ancestor=$id")" || return 1
    [[ -z "$users" ]] || continue
    [[ "$(deployment_image_id "$repo:$tag")" == "$id" ]] || return 1
    echo "Delivery $current: removing unused local tag $repo:$tag ($id)"
    docker image rm --no-prune "$repo:$tag" || return 1
    count=$((count + 1))
    if (( count >= 20 )); then break; fi
  done <<< "$inventory"
  echo "Delivery $current: removed $count local tags, retained rollback $previous."
}
