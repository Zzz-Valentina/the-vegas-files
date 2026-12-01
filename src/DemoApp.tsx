import App from './App';
import './styles/session.css';
import { DemoProvider } from './data/DemoProvider';
export default function DemoApp() {
  return (
    <DemoProvider>
      <App />
    </DemoProvider>
  );
}
