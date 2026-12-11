import { ScrollView, View, type ScrollViewProps } from 'react-native'
import type { PropsWithChildren } from 'react'
import { cn } from 'heroui-native/utils'

type ShellUiPageProps = PropsWithChildren<{
  centered?: boolean
  contentClassName?: string
  contentContainerClassName?: string
  refreshControl?: ScrollViewProps['refreshControl']
}>

export function ShellUiPage({
  centered,
  contentClassName,
  contentContainerClassName,
  refreshControl,
  children,
}: ShellUiPageProps) {
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ flexGrow: 1 }}
      contentContainerClassName={cn(
        'gap-5 px-5 pb-10 pt-2',
        {
          'flex-grow justify-center ': centered,
        },
        contentContainerClassName,
      )}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}
      showsVerticalScrollIndicator={false}
    >
      <View className={cn('gap-5', contentClassName)}>{children}</View>
    </ScrollView>
  )
}
