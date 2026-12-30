import { sampleWorkspace } from "@/data/workspace";
import type { WorkspaceEvent } from "@/types";
import { read, write } from "./sampleStorage";

/** Sample only: an organizer's events and changes stay in this browser tab. */
const WORKSPACE = "convia-workspace";

export const loadWorkspace = () => read<WorkspaceEvent[]>(WORKSPACE) ?? sampleWorkspace(Date.now());
export const saveWorkspace = (events: WorkspaceEvent[]) => write(WORKSPACE, events);
