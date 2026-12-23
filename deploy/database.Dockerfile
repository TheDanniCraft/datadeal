# PostgreSQL with the DataDeal role bootstrap baked in, so hosts that cannot
# bind-mount files from the repository (Coolify) still run it on first start.
FROM postgres:17-bookworm@sha256:b05ed042e6779f57c6a9b67eb475035c254a7ac8b6dfb1280491aa5bd83da3b8
COPY init-db.sql /docker-entrypoint-initdb.d/10-datadeal.sql
