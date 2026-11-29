'use client';
import dynamic from 'next/dynamic';
const Admin = dynamic(() => import('../../../src/features/admin/Admin'), { ssr: false, loading: () => <div className="min-h-screen bg-[#07132f]" /> });
export default function AdminLoginPage() { return <Admin />; }
