# PostgreSQL with the DataDeal role bootstrap baked in, so hosts that cannot
# bind-mount files from the repository (Coolify) still run it on first start.
FROM postgres:17-bookworm@sha256:1eff563f6c868b9b433566e9f3cf6e5c79fbd3b95bf70ec7277d376cdbfc50d7
COPY init-db.sql /docker-entrypoint-initdb.d/10-datadeal.sql
