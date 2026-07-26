import { serializeReport } from '@/lib/serialize-report'
import Page1 from '@/components/report/Page1'
import Page2 from '@/components/report/Page2'
import Page3 from '@/components/report/Page3'
import Page4 from '@/components/report/Page4'

interface Props {
  params: Promise<{ id: string }>
}

export default async function ReportPage({ params }: Props) {
  const { id } = await params
  const data = await serializeReport(id)

  if (!data) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F8F9FA]">
        <div className="text-center p-8 max-w-md">
          <div className="text-4xl mb-2">⚽</div>
          <h1 className="text-xl font-bold text-[#141C3A] mb-1">Rapor Bulunamadı</h1>
          <p className="text-sm text-[#6C757D]">
            Scout raporu veritabanında bulunamadı veya henüz oluşturulmamış.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="report print-wrapper min-h-screen bg-[#F8F9FA] py-6">
      <div className="max-w-[210mm] mx-auto space-y-2">
        <Page1 data={data} />
        <Page2 data={data} />
        <Page3 data={data} />
        <Page4 data={data} />
      </div>
    </div>
  )
}
