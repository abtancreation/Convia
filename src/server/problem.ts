/** Something the person can be told about, with the HTTP status that goes with it. */
export class Problem extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}
