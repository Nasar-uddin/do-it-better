import './App.css';
import {
  AppServicesProvider,
  useBoards,
  useNoteboardService,
} from './presentation/index.ts';

function AppShell() {
  const noteboard = useNoteboardService();
  const capabilities = noteboard.getStorageCapabilities();
  const { boards, isLoading, error } = useBoards();

  return (
    <main style={{ maxWidth: 720, margin: '3rem auto', padding: '0 1.5rem', textAlign: 'left' }}>
      <h1>Collaborative Noteboard</h1>
      <p>
        Clean architecture base initialized. Active storage:{' '}
        <strong>{capabilities.label}</strong> ({capabilities.mode})
      </p>

      {isLoading && <p>Loading boards...</p>}
      {error && <p role="alert">Failed to load boards: {error.message}</p>}

      {!isLoading && !error && (
        <section aria-label="Seeded boards">
          <h2>Boards ({boards.length})</h2>
          <ul>
            {boards.map((board) => (
              <li key={board.id}>
                <strong>{board.title}</strong> — {board.columns.length} columns
                {board.kind === 'coding_project' ? ' (coding project)' : ''}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function App() {
  return (
    <AppServicesProvider>
      <AppShell />
    </AppServicesProvider>
  );
}

export default App;
