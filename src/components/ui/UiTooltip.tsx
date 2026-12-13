import React from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';

interface UiTooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  side?: 'top' | 'bottom' | 'left' | 'right';
}

export const UiTooltip: React.FC<UiTooltipProps> = ({ content, children, side = 'bottom' }) => {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="ui-tooltip-content" side={side} sideOffset={6}>
          {content}
          <Tooltip.Arrow className="ui-tooltip-arrow" width={10} height={5} />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
};
