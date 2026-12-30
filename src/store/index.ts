import { configureStore } from "@reduxjs/toolkit";
import checkout from "./slices/checkoutSlice";
import organizer from "./slices/organizerSlice";
import workspace from "./slices/workspaceSlice";

export const makeStore = () => configureStore({ reducer: { checkout, organizer, workspace } });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
