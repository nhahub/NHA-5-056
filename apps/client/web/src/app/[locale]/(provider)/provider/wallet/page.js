import {setRequestLocale} from 'next-intl/server';
import {SimulationFinance} from '@/features/booking/components/SimulationFinance';
export default async function Page({params}){const {locale}=await params;setRequestLocale(locale);return <SimulationFinance role="provider"/>;}
