// Placeholders: each call fails with a clear message until the backend is connected.
function notConnected(): never {
  throw new Error("Accounts aren't connected to the backend yet.");
}

export const logIn: (email: string, password: string) => Promise<void> = async () => notConnected();
export const signUp: (name: string, email: string, password: string) => Promise<void> = async () => notConnected();
export const requestPasswordReset: (email: string) => Promise<void> = async () => notConnected();
export const resetPassword: (password: string) => Promise<void> = async () => notConnected();
