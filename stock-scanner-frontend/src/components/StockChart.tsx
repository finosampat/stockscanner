import { useState } from 'react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Loader2, BarChart3 } from 'lucide-react'

interface HistoricalDataPoint {
  date: string
  price: number
  ma_50?: number
  ma_200?: number
}

interface HistoricalData {
  symbol: string
  data: HistoricalDataPoint[]
}

interface StockChartProps {
  symbol: string
}

export function StockChart({ symbol }: StockChartProps) {
  const [chartData, setChartData] = useState<HistoricalDataPoint[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isOpen, setIsOpen] = useState(false)

  const fetchChartData = async () => {
    setLoading(true)
    setError('')
    
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/stock/${symbol}/history?period=1y`)
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data: HistoricalData = await response.json()
      setChartData(data.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch chart data')
    } finally {
      setLoading(false)
    }
  }

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (open && chartData.length === 0) {
      fetchChartData()
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="w-full">
          <BarChart3 className="mr-2 h-4 w-4" />
          View Chart
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{symbol} - 1 Year Price Chart</DialogTitle>
        </DialogHeader>
        <div className="h-96">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="h-8 w-8 animate-spin" />
              <span className="ml-2">Loading chart data...</span>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center h-full text-red-600">
              <span>Error: {error}</span>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value) => new Date(value).toLocaleDateString()}
                />
                <YAxis 
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value) => `$${value.toFixed(2)}`}
                />
                <Tooltip 
                  labelFormatter={(value) => new Date(value).toLocaleDateString()}
                  formatter={(value: number, name: string) => {
                    if (value === null || value === undefined) return [null, name];
                    return [`$${value.toFixed(2)}`, name];
                  }}
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="price" 
                  stroke="#2563eb" 
                  strokeWidth={2}
                  dot={false}
                  name="Price"
                />
                <Line 
                  type="monotone" 
                  dataKey="ma_50" 
                  stroke="#94a3b8" 
                  strokeWidth={1.5}
                  dot={false}
                  name="50-Day MA"
                  connectNulls={false}
                />
                <Line 
                  type="monotone" 
                  dataKey="ma_200" 
                  stroke="#cbd5e1" 
                  strokeWidth={1.5}
                  dot={false}
                  name="200-Day MA"
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
