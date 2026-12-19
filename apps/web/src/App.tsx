import { AppServicesProvider, AppShell } from './presentation/index.ts';

function App() {
  return (
    <AppServicesProvider>
      <AppShell />
    </AppServicesProvider>
  );
}

export default App;
