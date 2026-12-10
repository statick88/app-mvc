"""The controller translates HTTP requests into model operations."""

import psycopg.errors
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response

from app.models.vendedores import VendedorModel
from app.schemas import VendedorInput, VendedorOutput

router = APIRouter(prefix="/api")


def get_model(request: Request) -> VendedorModel:
    return request.app.state.vendedores


Model = Annotated[VendedorModel, Depends(get_model)]


@router.get("/vendedores", response_model=list[VendedorOutput])
def list_sellers(model: Model, q: str = Query(default="", max_length=200)):
    return model.list(q)


@router.get("/vendedores/{seller_id}", response_model=VendedorOutput)
def get_seller(seller_id: int, model: Model):
    seller = model.get(seller_id)
    if seller is None:
        raise HTTPException(404, "Vendedor no encontrado")
    return seller


@router.post("/vendedores", status_code=201, response_model=VendedorOutput)
def create_seller(values: VendedorInput, model: Model):
    try:
        return model.create(values.model_dump())
    except psycopg.errors.IntegrityError:
        raise HTTPException(409, "La cédula ya está registrada") from None


@router.put("/vendedores/{seller_id}", response_model=VendedorOutput)
def update_seller(seller_id: int, values: VendedorInput, model: Model):
    try:
        seller = model.update(seller_id, values.model_dump())
    except psycopg.errors.IntegrityError:
        raise HTTPException(409, "La cédula ya está registrada") from None
    if seller is None:
        raise HTTPException(404, "Vendedor no encontrado")
    return seller


@router.delete("/vendedores/{seller_id}", status_code=204)
def delete_seller(seller_id: int, model: Model):
    if not model.delete(seller_id):
        raise HTTPException(404, "Vendedor no encontrado")
    return Response(status_code=204)
