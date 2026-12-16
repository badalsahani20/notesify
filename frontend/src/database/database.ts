import Dexie from "dexie";
import { dbSchemaV1, dbSchemaV2, dbSchemaV3, dbSchemaV4 } from "./tables";
import type { Note } from "@/store/useNoteStore";
import type { Folder } from "@/store/useFolderStore";
import type { Todo } from "@/api/todos";

export interface SyncOperation {
    id?: number;
    action: "CREATE" | "UPDATE" | "DELETE" | "HARD_DELETE_NOTE";
    entity: "note" | "folder" | "todo";
    entityId: string;
    payload: unknown;
    timestamp: number;
}

export interface ConflictRecord {
    id?: number;
    entity: "note" | "folder" | "todo";
    entityId: string;
    action: "CREATE" | "UPDATE" | "DELETE" | "HARD_DELETE_NOTE";
    operation: SyncOperation; // The exact failed operation
    reason: "VERSION_CONFLICT" | "PERMANENT_FAILURE";
    status: "UNRESOLVED" | "RESOLVED";
    localVersion: number;
    serverVersion?: number;
    localDraft?: Partial<Note>;
    serverState?: any;
    timestamp: number;
}

export interface SyncMetaRecord {
    key: string;
    value: string;
}

export class NotesDatabase extends Dexie {
    notes!: Dexie.Table<Note, string>;
    folders!: Dexie.Table<Folder, string>;
    syncQueue!: Dexie.Table<SyncOperation, number>;
    conflictLog!: Dexie.Table<ConflictRecord, number>;
    syncMeta!: Dexie.Table<SyncMetaRecord, string>;
    todos!: Dexie.Table<Todo, string>;

    constructor() {
        super("NotesifyDB");
        this.version(1).stores(dbSchemaV1);
        this.version(2).stores(dbSchemaV2);
        this.version(3).stores(dbSchemaV3);
        this.version(4).stores(dbSchemaV4);
    }
}

export const db = new NotesDatabase();