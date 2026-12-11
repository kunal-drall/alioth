import { useLocalSearchParams } from 'expo-router'

import { AutopilotScreen } from '@/features/alioth/autopilot-screen'

export default function AutopilotStrategy() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <AutopilotScreen id={id} key={id} />
}
