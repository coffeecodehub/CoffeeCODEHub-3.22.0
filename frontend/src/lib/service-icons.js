import { HiComputerDesktop, HiCodeBracketSquare, HiDevicePhoneMobile, HiSwatch, HiShoppingBag, HiChartBar, HiRocketLaunch, HiCircleStack, HiServerStack, HiCloud, HiShieldCheck, HiCamera, HiGlobeAlt, HiSquare3Stack3D, HiArrowTrendingUp, HiBriefcase, HiBolt } from 'react-icons/hi2';
export const SERVICE_ICON_OPTIONS = [
 ['monitor','Website / Monitor',HiComputerDesktop],['code','Software Engineering',HiCodeBracketSquare],['mobile','Mobile App',HiDevicePhoneMobile],['palette','Product / UI Design',HiSwatch],['cart','E-commerce',HiShoppingBag],['marketing','Digital Marketing',HiChartBar],['rocket','Launch / Strategy',HiRocketLaunch],['database','Database',HiCircleStack],['server','Backend / Server',HiServerStack],['cloud','Cloud',HiCloud],['shield','Security',HiShieldCheck],['camera','Media / Creative',HiCamera],['globe','Web / Global',HiGlobeAlt],['layers','Platforms / Systems',HiSquare3Stack3D],['trending','Analytics / Growth',HiArrowTrendingUp],['briefcase','Business',HiBriefcase],['zap','Automation',HiBolt]
];
export const SERVICE_ICONS = Object.fromEntries(SERVICE_ICON_OPTIONS.map(([id,,Icon])=>[id,Icon]));
SERVICE_ICONS.bullhorn = HiChartBar;
