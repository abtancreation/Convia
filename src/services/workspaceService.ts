import { sampleWorkspace } from "@/data/workspace";
import { live } from "@/lib/live";
import type { Workspace } from "@/types";
import { api } from "./api";
import { read, write } from "./sampleStorage";

/** Real events come from the backend once it is on. Until then, samples and changes stay in this browser tab. */
const WORKSPACE = "convia-workspace-2";

export async function loadWorkspace(): Promise<Workspace> {
  return live ? api("workspace") : (read<Workspace>(WORKSPACE) ?? sampleWorkspace(Date.now()));
}
export const saveWorkspace = (workspace: Workspace) => !live && write(WORKSPACE, workspace);
