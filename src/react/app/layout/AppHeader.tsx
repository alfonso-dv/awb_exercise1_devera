import logoUrl from "../../../../assets/logo/logo.svg";
import { LiveStatus } from "./LiveStatus.tsx";
import { NavBar } from "./NavBar.tsx";

export function AppHeader() {
  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand">
          <img
            src={logoUrl}
            alt="Project ReMotion logo"
            className="brand-logo"
          />
          <div>
            <h1>Project ReMotion</h1>
            <p className="subtitle">
              Investigate the failure of an AI-assisted rehabilitation robot.
            </p>
            <LiveStatus />
          </div>
        </div>
        <NavBar />
      </div>
    </header>
  );
}
