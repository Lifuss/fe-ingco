import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import {
  forgotPasswordThunk,
  loginThunk,
  logoutThunk,
  refreshTokenThunk,
  registerClientThunk,
  registerThunk,
} from './operation';
import { Product } from '@/lib/types';
import { toast } from 'react-toastify';
import { normalizeUser } from '@/lib/utils';

interface AuthUserState {
  isVerified: boolean;
  login: string;
  role: string;
  favorites: Product[];
  firstName: string;
  lastName: string;
  surName: string;
  email: string;
  phone: string;
}

interface AuthState {
  user: AuthUserState;
  localStorageCart: {
    productId: Product;
    quantity: number;
    id: number;
  }[];
  token: string;
  isAuthenticated: boolean;
  isB2b: boolean;
  isLoading: boolean;
}

const initialState: AuthState = {
  user: {
    isVerified: false,
    login: '',
    role: '',
    favorites: [],
    firstName: '',
    lastName: '',
    surName: '',
    email: '',
    phone: '',
  },
  localStorageCart: [],
  token: '',
  isAuthenticated: false,
  isB2b: false,
  isLoading: false,
};

function applyAuthenticatedSession(state: AuthState, payload: unknown, overrideIsB2b?: boolean) {
  const raw = payload as { token: string; isB2b?: boolean };
  state.token = raw.token;
  state.isAuthenticated = true;
  const normalizedUser = normalizeUser(payload);
  state.isB2b =
    overrideIsB2b !== undefined ? overrideIsB2b : (normalizedUser.isB2b ?? Boolean(raw.isB2b));
  state.isLoading = false;
  state.user.isVerified = normalizedUser.isVerified;
  state.user.login = normalizedUser.login;
  state.user.role = normalizedUser.role;
  state.user.favorites = normalizedUser.favorites as unknown as Product[];
  state.user.firstName = normalizedUser.firstName;
  state.user.lastName = normalizedUser.lastName;
  state.user.email = normalizedUser.email;
  state.user.phone = normalizedUser.phone;
  state.user.surName = normalizedUser.surName;
}

const authStateSlice = createSlice({
  name: 'authSlice',
  initialState,
  reducers: {
    clearAuthState: () => {
      return initialState;
    },
    clearLocalStorageCart: (state) => {
      state.localStorageCart = [];
    },
    setFavorites: (state, { payload }) => {
      state.user.favorites = payload;
    },
    addProductToLocalStorageCart: (state, { payload }) => {
      const product = state.localStorageCart.find((p) => p.id === payload.id);
      const addedQuantity = payload.quantity || 1;
      if (product) {
        product.quantity += addedQuantity;
      } else {
        state.localStorageCart.push({ ...payload, quantity: addedQuantity });
      }
    },
    removeProductFromLocalStorageCart: (state, { payload }) => {
      state.localStorageCart = state.localStorageCart.filter((p) => p.id !== payload);
    },
    decreaseProductQuantityInLocalStorageCart: (state, { payload }) => {
      const product = state.localStorageCart.find((p) => p.id === payload);
      if (product) {
        if (product.quantity <= 1) {
          state.localStorageCart = state.localStorageCart.filter((p) => p.id !== payload);
        } else {
          product.quantity -= 1;
        }
      }
    },
    increaseProductQuantityInLocalStorageCart: (state, { payload }) => {
      state.localStorageCart = state.localStorageCart.map((product) =>
        product.id === payload ? { ...product, quantity: product.quantity + 1 } : product,
      );
    },
    setProductQuantityInLocalStorageCart: (
      state,
      { payload }: { payload: { id: number; quantity: number } },
    ) => {
      const product = state.localStorageCart.find((p) => p.id === payload.id);
      if (product) {
        product.quantity = Math.max(1, payload.quantity);
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(registerThunk.fulfilled, (state, { payload }) => {
        if (payload?.token) {
          applyAuthenticatedSession(state, payload);
        } else {
          state.isLoading = false;
        }
      })
      .addCase(registerClientThunk.fulfilled, (state, { payload }) => {
        if (payload?.token) {
          applyAuthenticatedSession(state, payload, false);
        } else {
          state.isLoading = false;
        }
      })
      .addCase(logoutThunk.fulfilled, (state) => {
        Object.assign(state, initialState);
      })
      .addCase(logoutThunk.rejected, (state) => {
        Object.assign(state, initialState);
      })
      .addCase(forgotPasswordThunk.fulfilled, () => {
        toast.success(`Інструкцію для зміни паролю відправлено на пошту`);
      })
      .addMatcher(
        isAnyOf(loginThunk.fulfilled, refreshTokenThunk.fulfilled),
        (state, { payload }) => {
          applyAuthenticatedSession(state, payload);
        },
      )
      .addMatcher(
        isAnyOf(
          loginThunk.pending,
          registerThunk.pending,
          registerClientThunk.pending,
          refreshTokenThunk.pending,
          logoutThunk.pending,
        ),
        (state) => {
          state.isLoading = true;
        },
      )
      .addMatcher(isAnyOf(forgotPasswordThunk.rejected, logoutThunk.rejected), (state) => {
        state.isLoading = false;
      })
      .addMatcher(
        isAnyOf(
          loginThunk.rejected,
          refreshTokenThunk.rejected,
          registerThunk.rejected,
          registerClientThunk.rejected,
        ),
        (state) => {
          state.isLoading = false;
          state.isAuthenticated = false;
          state.token = '';
        },
      );
  },
});

export const {
  clearAuthState,
  clearLocalStorageCart,
  setFavorites,
  addProductToLocalStorageCart,
  increaseProductQuantityInLocalStorageCart,
  setProductQuantityInLocalStorageCart,
  decreaseProductQuantityInLocalStorageCart,
  removeProductFromLocalStorageCart,
} = authStateSlice.actions;

export const authSlice = authStateSlice.reducer;
