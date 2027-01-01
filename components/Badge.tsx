// The kit's badge, kept on one line: on a phone a card title squeezes it and « 0 / 14 » broke in two.
import type { ComponentProps } from 'react';
import { Badge as KitBadge } from './ui';

export const Badge = (props: ComponentProps<typeof KitBadge>) => <span style={{ whiteSpace: 'nowrap', flex: 'none' }}><KitBadge {...props} /></span>;
