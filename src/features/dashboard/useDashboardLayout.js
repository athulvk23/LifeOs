import { useMemo } from "react";
import { DEFAULT_DASHBOARD_ORDER, WIDGET_DEFS } from "../../shared/config/dashboard";

export function useDashboardLayout({ dashboardOrder, hiddenWidgets, defaultDashboardLayout }) {
  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;

  const order = useMemo(() => {
    if (!dashboardOrder || dashboardOrder.length === 0) return DEFAULT_DASHBOARD_ORDER;
    return dashboardOrder.filter(id => WIDGET_DEFS[id]);
  }, [dashboardOrder]);

  const displayOrder = useMemo(() => {
    return order.filter(id => WIDGET_DEFS[id] && !hiddenWidgets?.includes(id));
  }, [order, hiddenWidgets]);

  const focusLayout = useMemo(() => {
    return ["score", "focus", "tasks", "habits"].filter(id => !hiddenWidgets?.includes(id));
  }, [hiddenWidgets]);

  const saveCurrentLayoutAsDefault = () => {
    return {
      order: displayOrder,
      hidden: hiddenWidgets || [],
    };
  };

  const applyDefaultLayout = () => {
    const layout = defaultDashboardLayout || { order: DEFAULT_DASHBOARD_ORDER, hidden: [] };
    return {
      nextOrder: (layout.order || DEFAULT_DASHBOARD_ORDER).filter(id => WIDGET_DEFS[id]),
      nextHidden: layout.hidden || [],
    };
  };

  return {
    order,
    displayOrder,
    focusLayout,
    isMobile,
    saveCurrentLayoutAsDefault,
    applyDefaultLayout,
  };
}
