import type { NoteCard } from './entities/index.ts';

export class DomainError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
  }
}

export class NotFoundError extends DomainError {
  constructor(resource: string, id: string) {
    super('NOT_FOUND', `${resource} "${id}" was not found.`);
    this.name = 'NotFoundError';
  }
}

export class VersionConflictError extends DomainError {
  readonly expectedVersion: number;
  readonly actualVersion: number;
  readonly latestNote: NoteCard;

  constructor(expectedVersion: number, latestNote: NoteCard) {
    super(
      'VERSION_CONFLICT',
      `Version conflict on note "${latestNote.id}": expected v${expectedVersion}, found v${latestNote.version}.`,
    );
    this.name = 'VersionConflictError';
    this.expectedVersion = expectedVersion;
    this.actualVersion = latestNote.version;
    this.latestNote = latestNote;
  }
}

export class PermissionError extends DomainError {
  constructor(message: string) {
    super('PERMISSION_DENIED', message);
    this.name = 'PermissionError';
  }
}
