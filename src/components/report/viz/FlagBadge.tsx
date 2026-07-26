const COUNTRY_FLAGS: Record<string, string> = {
  'Argentina': '🇦🇷', 'Brazil': '🇧🇷', 'Uruguay': '🇺🇾', 'Colombia': '🇨🇴',
  'Chile': '🇨🇱', 'Ecuador': '🇪🇨', 'Peru': '🇵🇪', 'Paraguay': '🇵🇾',
  'Venezuela': '🇻🇪', 'Bolivia': '🇧🇴',
  'Spain': '🇪🇸', 'Italy': '🇮🇹', 'France': '🇫🇷', 'Germany': '🇩🇪',
  'Portugal': '🇵🇹', 'England': '🇬🇧', 'Netherlands': '🇳🇱', 'Belgium': '🇧🇪',
  'Turkey': '🇹🇷', 'Greece': '🇬🇷', 'Croatia': '🇭🇷', 'Serbia': '🇷🇸',
  'Switzerland': '🇨🇭', 'Denmark': '🇩🇰', 'Sweden': '🇸🇪', 'Norway': '🇳🇴',
  'Poland': '🇵🇱', 'Czech Republic': '🇨🇿', 'Slovakia': '🇸🇰', 'Hungary': '🇭🇺',
  'Austria': '🇦🇹', 'Romania': '🇷🇴', 'Bulgaria': '🇧🇬', 'Ukraine': '🇺🇦',
  'Russia': '🇷🇺',
  'USA': '🇺🇸', 'Canada': '🇨🇦', 'Mexico': '🇲🇽',
  'Nigeria': '🇳🇬', 'Senegal': '🇸🇳', 'Ghana': '🇬🇭', 'Cameroon': '🇨🇲',
  'Ivory Coast': '🇨🇮', 'Morocco': '🇲🇦', 'Egypt': '🇪🇬', 'Algeria': '🇩🇿',
  'Tunisia': '🇹🇳', 'South Africa': '🇿🇦',
  'Japan': '🇯🇵', 'South Korea': '🇰🇷', 'China': '🇨🇳', 'Australia': '🇦🇺',
  'Saudi Arabia': '🇸🇦', 'Iran': '🇮🇷', 'Qatar': '🇶🇦', 'UAE': '🇦🇪',
}

interface Props {
  country: string
  size?: number
}

export default function FlagBadge({ country, size = 14 }: Props) {
  const flag = COUNTRY_FLAGS[country] || '🏳️'
  return (
    <span className="inline-flex items-center gap-1 text-[9px] text-[#6C757D]" title={country}>
      <span style={{ fontSize: size }}>{flag}</span>
      <span>{country}</span>
    </span>
  )
}
