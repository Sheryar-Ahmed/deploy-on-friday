#!/usr/bin/env bash
# Needs docker, kind and kubectl.
#   scripts/cluster.sh up     create the cluster
#   scripts/cluster.sh down   delete it
set -euo pipefail
cd "$(dirname "$0")/.."
cluster=deploy-on-friday
argo=https://github.com/argoproj/argo-rollouts/releases/download/v1.11.0/install.yaml

case "${1:-}" in
  up)
    docker build --quiet --tag deploy-on-friday:dev .
    kind create cluster --name "$cluster" --wait 120s
    kind load docker-image deploy-on-friday:dev --name "$cluster"
    kubectl create namespace argo-rollouts
    kubectl apply --namespace argo-rollouts --server-side -f "$argo" > /dev/null
    kubectl apply -f deploy/base.yaml
    kubectl rollout status --timeout=180s --namespace argo-rollouts deployment/argo-rollouts
    kubectl rollout status --timeout=180s deployment/bank
    kubectl rollout status --timeout=180s deployment/prometheus
    ;;
  down) kind delete cluster --name "$cluster" ;;
  *) echo "usage: $0 up | down" >&2; exit 2 ;;
esac
