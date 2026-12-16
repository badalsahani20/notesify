import { RemoteNoteDataSource } from "./api/RemoteNoteDataSource";
import { LocalNoteDataSource } from "@/datasources/local/LocalNoteDataSource";
import { RemoteFolderDataSource } from "./api/RemoteFolderDataSource";
import { LocalFolderDataSource } from "@/datasources/local/LocalFolderDataSource";
import { RemoteTodoDataSource } from "./api/RemoteTodoDataSource";
import { LocalTodoDataSource } from "@/datasources/local/LocalTodoDataSource";
import { HybridNoteRepository } from "./HybridNoteRepository";
import { HybridFolderRepository } from "./HybridFolderRepository";
import { HybridTodoRepository } from "./HybridTodoRepository";

const noteRepository = new HybridNoteRepository(
    new LocalNoteDataSource(),
    new RemoteNoteDataSource()
);

const folderRepository = new HybridFolderRepository(
    new LocalFolderDataSource(),
    new RemoteFolderDataSource()
);

const todoRepository = new HybridTodoRepository(
    new LocalTodoDataSource(),
    new RemoteTodoDataSource()
);

export { noteRepository, folderRepository, todoRepository };