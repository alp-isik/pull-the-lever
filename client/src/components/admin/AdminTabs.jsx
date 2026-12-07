// The tabs on the admin page, by the ARIA tabs pattern: only the selected tab is in the Tab order,
// and the arrow keys, Home and End move to another tab.

function tabId(key) {
  return `admin-tab-${key}`;
}

function panelId(key) {
  return `admin-panel-${key}`;
}

export function focusTab(key) {
  document.getElementById(tabId(key)).focus();
}

// The index of the tab that a key press moves to, or null for any other key.
function nextTabIndex(pressedKey, index, tabCount) {
  if (pressedKey === "ArrowRight") {
    return (index + 1) % tabCount;
  }
  if (pressedKey === "ArrowLeft") {
    return (index - 1 + tabCount) % tabCount;
  }
  if (pressedKey === "Home") {
    return 0;
  }
  if (pressedKey === "End") {
    return tabCount - 1;
  }
  return null;
}

const tabClasses =
  "-mb-0.5 flex-1 rounded-t-lg border-b-4 px-2 pt-1 pb-2.5 text-center text-sm leading-tight font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:flex-none sm:px-1 sm:text-base";

// tabs: [{ key, label }]. onSelect(key) runs when the admin picks a tab.
export default function AdminTabs({ tabs, activeTab, onSelect }) {
  function handleKeyDown(event) {
    const index = tabs.findIndex((tab) => tab.key === activeTab);
    const nextIndex = nextTabIndex(event.key, index, tabs.length);
    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    const nextKey = tabs[nextIndex].key;
    onSelect(nextKey);
    focusTab(nextKey);
  }

  return (
    <div
      role="tablist"
      aria-label="Admin sections"
      className="flex gap-2 border-b-2 border-line sm:gap-8"
      onKeyDown={handleKeyDown}
    >
      {tabs.map((tab) => {
        const isSelected = tab.key === activeTab;
        return (
          <button
            key={tab.key}
            id={tabId(tab.key)}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-controls={panelId(tab.key)}
            tabIndex={isSelected ? 0 : -1}
            className={`${tabClasses} ${isSelected ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}
            onClick={() => onSelect(tab.key)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

// Every panel stays drawn, so a half-written dilemma is still there after a look at another tab.
export function TabPanel({ tabKey, activeTab, children }) {
  return (
    <div
      role="tabpanel"
      id={panelId(tabKey)}
      aria-labelledby={tabId(tabKey)}
      hidden={tabKey !== activeTab}
      className="flex flex-col gap-4"
    >
      {children}
    </div>
  );
}
