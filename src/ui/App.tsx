import { About } from './screens/About.tsx';
import { Exam } from './screens/Exam.tsx';
import { FreeTable } from './screens/FreeTable.tsx';
import { Home } from './screens/Home.tsx';
import { Notebook } from './screens/Notebook.tsx';
import { Principles } from './screens/Principles.tsx';
import { Settings } from './screens/Settings.tsx';
import { Train } from './screens/Train.tsx';
import { Counting } from './screens/Counting.tsx';
import { Bankroll } from './screens/Bankroll.tsx';
import { StoryScreen } from './story/StoryScreen.tsx';
import { UpdateToast } from './components/UpdateToast.tsx';
import { AppProvider, useApp } from './state.tsx';

function Router() {
  const { screen } = useApp();
  switch (screen.name) {
    case 'home':
      return <Home />;
    case 'story':
      return <StoryScreen />;
    case 'train':
      return <Train filter={screen.filter} />;
    case 'free':
      return <FreeTable />;
    case 'exam':
      return <Exam />;
    case 'notebook':
      return <Notebook />;
    case 'principles':
      return <Principles />;
    case 'about':
      return <About />;
    case 'settings':
      return <Settings />;
    case 'counting':
      return <Counting />;
    case 'bankroll':
      return <Bankroll />;
  }
}

export function App() {
  return (
    <AppProvider>
      <div className="app">
        <Router />
      </div>
      <UpdateToast />
    </AppProvider>
  );
}
