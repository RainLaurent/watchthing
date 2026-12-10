import {
  IconCloud,
  IconCloudFog,
  IconCloudRain,
  IconCloudSnow,
  IconCloudStorm,
  IconDroplet,
  IconMoonStars,
  IconSun,
  IconSunHigh,
} from '@tabler/icons-react';
import { describeWmoCode } from './useWeather';

type Props = {
  code: number;
  isDay: boolean;
  size?: number;
  className?: string;
  animated?: boolean;
};

export function WeatherIcon({ code, isDay, size = 36, className = '', animated = false }: Props) {
  const meta = describeWmoCode(code, isDay);
  const animClass = animated
    ? meta.kind === 'sun'
      ? 'icon-sun-spin'
      : 'icon-float'
    : '';
  const common = {
    size,
    stroke: 1.9,
    className: `${animClass} ${className}`.trim(),
    style: { color: meta.accent },
  };

  switch (meta.kind) {
    case 'sun':
      return <IconSun {...common} />;
    case 'moon':
      return <IconMoonStars {...common} />;
    case 'partly':
      return isDay ? <IconSunHigh {...common} /> : <IconMoonStars {...common} />;
    case 'cloud':
      return <IconCloud {...common} />;
    case 'fog':
      return <IconCloudFog {...common} />;
    case 'drizzle':
      return <IconDroplet {...common} />;
    case 'rain':
      return <IconCloudRain {...common} />;
    case 'snow':
      return <IconCloudSnow {...common} />;
    case 'storm':
      return <IconCloudStorm {...common} />;
  }
}
