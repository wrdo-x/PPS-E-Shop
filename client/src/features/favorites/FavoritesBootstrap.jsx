import { useEffect } from "react";
import { useDispatch } from "react-redux";
import api from "../../services/api";
import { getAccessToken } from "../../utils/authStorage";
import { clearFavorites, setFavoriteIds } from "./favoritesSlice";

export async function hydrateFavorites(dispatch) {
  if (!getAccessToken()) {
    dispatch(clearFavorites());
    return;
  }
  try {
    const data = await api.getFavoriteIds();
    dispatch(setFavoriteIds(data?.productIds || []));
  } catch {
    dispatch(clearFavorites());
  }
}

const FavoritesBootstrap = () => {
  const dispatch = useDispatch();

  useEffect(() => {
    hydrateFavorites(dispatch);
  }, [dispatch]);

  return null;
};

export default FavoritesBootstrap;
