from pydantic import BaseModel


class LocationOut(BaseModel):
    id: str
    name: str
    kind: str
    code: str | None = None
