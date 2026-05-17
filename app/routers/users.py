from fastapi import APIRouter, Depends
from ..models import User
from ..schemas import UserOut
from ..deps import get_current_user

router = APIRouter()


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user
