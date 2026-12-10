#!/usr/bin/env python3
"""Smoke test of the public MVC API through the Compose frontend endpoint."""

import json
import sys
import uuid
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BASE_URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8088"
checks = 0
created_id = None
seller_id = None


class SmokeFailure(Exception):
    pass


def request(path, method="GET", payload=None):
    url = f"{BASE_URL.rstrip('/')}{path}"
    body = json.dumps(payload).encode() if payload is not None else None
    headers = {"Content-Type": "application/json"} if body else {}
    try:
        with urlopen(
            Request(url, data=body, headers=headers, method=method), timeout=10
        ) as response:
            return response.status, response.read()
    except HTTPError as error:
        return error.code, error.read()
    except URLError as error:
        raise SmokeFailure("service is unreachable") from error


def expect_status(path, expected, method="GET", payload=None):
    global checks
    status, body = request(path, method, payload)
    checks += 1
    if status != expected:
        raise SmokeFailure(f"{method} {path} returned {status}, expected {expected}")
    return body


def expect_json(path, expected, method="GET", payload=None):
    body = expect_status(path, expected, method, payload)
    try:
        return json.loads(body)
    except json.JSONDecodeError as error:
        raise SmokeFailure(f"{method} {path} did not return JSON") from error


def main():
    global created_id, seller_id
    health = expect_json("/api/health", 200)
    if health != {"status": "ok"}:
        raise SmokeFailure("health response was unexpected")

    nonce = uuid.uuid4().hex[:12]
    client = {"cedula": f"SMOKE-{nonce}", "nombres": "Smoke", "apellidos": "Temporal"}
    created = expect_json("/api/clientes", 201, "POST", client)
    created_id = created.get("id")
    if not isinstance(created_id, int) or any(
        created.get(key) != value for key, value in client.items()
    ):
        raise SmokeFailure("create response was unexpected")

    clients = expect_json("/api/clientes", 200)
    if not isinstance(clients, list) or not any(
        item.get("id") == created_id for item in clients
    ):
        raise SmokeFailure("created client was absent from the list")

    searched = expect_json(f"/api/clientes?{urlencode({'q': nonce})}", 200)
    if not isinstance(searched, list) or [item.get("id") for item in searched] != [
        created_id
    ]:
        raise SmokeFailure("search did not isolate the synthetic client")

    fetched = expect_json(f"/api/clientes/{created_id}", 200)
    if fetched != created:
        raise SmokeFailure("get response differed from created client")

    updated_client = {**client, "nombres": "Smoke actualizado"}
    updated = expect_json(f"/api/clientes/{created_id}", 200, "PUT", updated_client)
    if updated.get("id") != created_id or any(
        updated.get(key) != value for key, value in updated_client.items()
    ):
        raise SmokeFailure("update response was unexpected")
    before_rejections = expect_json("/api/clientes", 200)
    if not isinstance(before_rejections, list):
        raise SmokeFailure("list response was not an array")

    expect_status("/api/clientes", 409, "POST", updated_client)
    if expect_json("/api/clientes", 200) != before_rejections:
        raise SmokeFailure("duplicate request changed stored data or count")

    invalid_client = {**updated_client, "nombres": "   "}
    expect_status("/api/clientes", 422, "POST", invalid_client)
    if expect_json("/api/clientes", 200) != before_rejections:
        raise SmokeFailure("invalid request changed stored data or count")

    expect_status(f"/api/clientes/{created_id}", 204, "DELETE")
    created_id = None
    expect_status(f"/api/clientes/{created['id']}", 404)

    seller = {"cedula": f"VSMOKE-{nonce}", "nombres": "Smoke", "apellidos": "Vendedor"}
    created_seller = expect_json("/api/vendedores", 201, "POST", seller)
    seller_id = created_seller.get("id")
    if not isinstance(seller_id, int) or any(
        created_seller.get(key) != value for key, value in seller.items()
    ):
        raise SmokeFailure("seller create response was unexpected")

    sellers = expect_json("/api/vendedores", 200)
    if not isinstance(sellers, list) or not any(
        item.get("id") == seller_id for item in sellers
    ):
        raise SmokeFailure("created seller was absent from the list")
    clients_after_seller = expect_json("/api/clientes", 200)
    if not isinstance(clients_after_seller, list) or any(
        item.get("cedula") == seller["cedula"] for item in clients_after_seller
    ):
        raise SmokeFailure("seller leaked into the clients collection")

    searched_seller = expect_json(f"/api/vendedores?{urlencode({'q': nonce})}", 200)
    if not isinstance(searched_seller, list) or [
        item.get("id") for item in searched_seller
    ] != [seller_id]:
        raise SmokeFailure("seller search did not isolate the synthetic seller")

    fetched_seller = expect_json(f"/api/vendedores/{seller_id}", 200)
    if fetched_seller != created_seller:
        raise SmokeFailure("seller get response differed from created seller")

    updated_seller = {**seller, "nombres": "Smoke actualizado"}
    updated_vendedor = expect_json(
        f"/api/vendedores/{seller_id}", 200, "PUT", updated_seller
    )
    if updated_vendedor.get("id") != seller_id or any(
        updated_vendedor.get(key) != value for key, value in updated_seller.items()
    ):
        raise SmokeFailure("seller update response was unexpected")
    before_seller_rejections = expect_json("/api/vendedores", 200)

    expect_status("/api/vendedores", 409, "POST", updated_seller)
    if expect_json("/api/vendedores", 200) != before_seller_rejections:
        raise SmokeFailure("duplicate seller request changed stored data or count")

    expect_status("/api/vendedores", 422, "POST", {**updated_seller, "nombres": "   "})
    if expect_json("/api/vendedores", 200) != before_seller_rejections:
        raise SmokeFailure("invalid seller request changed stored data or count")

    expect_status(f"/api/vendedores/{seller_id}", 204, "DELETE")
    seller_id = None
    expect_status(f"/api/vendedores/{created_seller['id']}", 404)


if __name__ == "__main__":
    failure = None
    cleanup_failed = False
    try:
        main()
    except SmokeFailure as error:
        failure = str(error)
    except Exception:
        failure = "unexpected client response"
    finally:
        if created_id is not None:
            try:
                status, _ = request(f"/api/clientes/{created_id}", "DELETE")
                cleanup_failed = status not in (204, 404)
            except SmokeFailure:
                cleanup_failed = True
        if seller_id is not None:
            try:
                status, _ = request(f"/api/vendedores/{seller_id}", "DELETE")
                cleanup_failed = cleanup_failed or status not in (204, 404)
            except SmokeFailure:
                cleanup_failed = True

    if failure is not None:
        print(f"smoke: failed after {checks} checks: {failure}", file=sys.stderr)
    if cleanup_failed:
        print("smoke: cleanup failed", file=sys.stderr)
    if failure is not None or cleanup_failed:
        sys.exit(1)
    print(f"smoke: {checks} checks passed; synthetic client and seller cleaned")
