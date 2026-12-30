import { sampleWorkspace } from "@/data/workspace";
import type { Workspace } from "@/types";
import { read, write } from "./sampleStorage";

/** Sample only: an organizer's events and changes stay in this browser tab. */
const WORKSPACE = "convia-workspace-2";

export const loadWorkspace = () => read<Workspace>(WORKSPACE) ?? sampleWorkspace(Date.now());
export const saveWorkspace = (workspace: Workspace) => write(WORKSPACE, workspace);
