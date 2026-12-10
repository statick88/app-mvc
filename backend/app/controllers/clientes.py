"""The controller translates HTTP requests into model operations."""

import psycopg.errors
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response

from app.models.clientes import ClienteModel
from app.schemas import ClienteInput, ClienteOutput

router = APIRouter(prefix="/api")


def get_model(request: Request) -> ClienteModel:
    return request.app.state.clientes


Model = Annotated[ClienteModel, Depends(get_model)]


@router.get("/health")
def health():
    return {"status": "ok"}


@router.get("/clientes", response_model=list[ClienteOutput])
def list_clients(model: Model, q: str = Query(default="", max_length=200)):
    return model.list(q)


@router.get("/clientes/{client_id}", response_model=ClienteOutput)
def get_client(client_id: int, model: Model):
    client = model.get(client_id)
    if client is None:
        raise HTTPException(404, "Cliente no encontrado")
    return client


@router.post("/clientes", status_code=201, response_model=ClienteOutput)
def create_client(values: ClienteInput, model: Model):
    try:
        return model.create(values.model_dump())
    except psycopg.errors.IntegrityError:
        raise HTTPException(409, "La cédula ya está registrada") from None


@router.put("/clientes/{client_id}", response_model=ClienteOutput)
def update_client(client_id: int, values: ClienteInput, model: Model):
    try:
        client = model.update(client_id, values.model_dump())
    except psycopg.errors.IntegrityError:
        raise HTTPException(409, "La cédula ya está registrada") from None
    if client is None:
        raise HTTPException(404, "Cliente no encontrado")
    return client


@router.delete("/clientes/{client_id}", status_code=204)
def delete_client(client_id: int, model: Model):
    if not model.delete(client_id):
        raise HTTPException(404, "Cliente no encontrado")
    return Response(status_code=204)
