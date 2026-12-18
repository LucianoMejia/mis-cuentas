# Alternativa a Pterodactyl: correr con Docker.
FROM golang:1.24-alpine AS build
WORKDIR /src
COPY . .
ARG VERSION=docker
RUN CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -X main.version=${VERSION}" -o /mis-cuentas . && mkdir -p /data

FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /app
COPY --from=build /mis-cuentas /app/mis-cuentas
COPY --from=build --chown=65532:65532 /data /app/data
ENV DATA_DIR=/app/data PORT=3000
EXPOSE 3000
VOLUME ["/app/data"]
ENTRYPOINT ["/app/mis-cuentas"]
