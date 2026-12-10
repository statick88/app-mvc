from pydantic import BaseModel, ConfigDict, Field


class ClienteInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    cedula: str = Field(min_length=1, max_length=20)
    nombres: str = Field(min_length=1, max_length=100)
    apellidos: str = Field(min_length=1, max_length=100)


class ClienteOutput(ClienteInput):
    id: int


class VendedorInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    cedula: str = Field(min_length=1, max_length=20)
    nombres: str = Field(min_length=1, max_length=100)
    apellidos: str = Field(min_length=1, max_length=100)


class VendedorOutput(VendedorInput):
    id: int
