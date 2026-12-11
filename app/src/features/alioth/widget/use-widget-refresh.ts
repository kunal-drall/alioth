import { useEffect } from 'react'
import { requestWidgetUpdate } from 'react-native-android-widget'

import { MOVERS_WIDGET } from './movers-widget'
import { renderMoversWidget } from './widget-task-handler'

/** Android refreshes widgets at most every 30 minutes; refresh it whenever Alioth opens too. */
export function useWidgetRefresh() {
  useEffect(() => {
    void requestWidgetUpdate({ widgetName: MOVERS_WIDGET, renderWidget: () => renderMoversWidget() }).catch(() => undefined)
  }, [])
}
