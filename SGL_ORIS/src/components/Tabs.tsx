import React from 'react';

interface TabItem {
  id: string;
  label: React.ReactNode;
  icon?: string;
}

interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onTabChange: (tab: string) => void;
  className?: string;
  style?: React.CSSProperties;
}

const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, onTabChange, className = '', style }) => {
  return (
    <div className={`tabs-container ${className}`} style={style}>
      <style>{`
        .tabs-container {
          display: flex;
          position: relative;
          border-bottom: 2px solid #e9ecef;
          overflow-x: hidden;
        }

        .tab {
          flex: none;
          min-width: fit-content;
          padding: 16px 24px;
          background: none;
          border: none;
          cursor: pointer;
          font-size: 14px;
          font-weight: 500;
          color: #6c757d;
          text-align: left;
          position: relative;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          white-space: nowrap;
          outline: none;
          margin-right: 8px;
        }

        .tab:hover {
          color: #495057;
          background-color: rgba(0, 0, 0, 0.02);
        }

        .tab.active {
          color: #dc3545;
          font-weight: 500;
        }

        .tab::after {
          content: '';
          position: absolute;
          bottom: -1px;
          left: 0;
          width: 100%;
          height: 2px;
          background-color: #dc3545;
          transform: scaleX(0);
          transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          transform-origin: center;
        }

        .tab.active::after {
          transform: scaleX(1);
        }

        .tab:not(.active):hover::after {
          transform: scaleX(0.3);
          background-color: #adb5bd;
        }

        /* Responsive */
        @media (max-width: 768px) {
          .tab {
            padding: 14px 20px;
            font-size: 13px;
          }
        }

        @media (max-width: 480px) {
          .tab {
            padding: 12px 16px;
            font-size: 12px;
          }
        }
      `}</style>

      {tabs.map((tab) => (
        <button
          key={tab.id}
          className={`tab ${activeTab === tab.id ? 'active' : ''}`}
          onClick={() => onTabChange(tab.id)}
        >
          {tab.icon && <i className={tab.icon} style={{ marginRight: '8px' }}></i>}
          {tab.label}
        </button>
      ))}
    </div>
  );
};

export default Tabs;
