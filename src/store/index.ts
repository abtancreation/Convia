import { configureStore } from "@reduxjs/toolkit";
import checkout from "./slices/checkoutSlice";

export const makeStore = () => configureStore({ reducer: { checkout } });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
