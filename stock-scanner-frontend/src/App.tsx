import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Loader2, TrendingUp, TrendingDown, Activity } from 'lucide-react'
import { StockChart } from '@/components/StockChart'
import './App.css'

interface StockData {
  symbol: string
  current_price: number
  ma_20: number
  ma_50: number
  ma_200: number
  rsi: number
  vwap: number
  last_updated: string
}

function App() {
  const [symbols, setSymbols] = useState('')
  const [stockData, setStockData] = useState<StockData[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const fetchStockData = async () => {
    if (!symbols.trim()) {
      setError('Please enter at least one stock symbol')
      return
    }

    setLoading(true)
    setError('')
    
    try {
      const symbolList = symbols.split(',').map(s => s.trim().toUpperCase()).filter(s => s)
      
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/stocks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ symbols: symbolList }),
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()
      setStockData(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch stock data')
    } finally {
      setLoading(false)
    }
  }

  const getRSIColor = (rsi: number) => {
    if (rsi >= 70) return 'bg-red-100 text-red-800'
    if (rsi <= 30) return 'bg-green-100 text-green-800'
    return 'bg-yellow-100 text-yellow-800'
  }

  const getRSILabel = (rsi: number) => {
    if (rsi >= 70) return 'Overbought'
    if (rsi <= 30) return 'Oversold'
    return 'Neutral'
  }

  const getTrendIcon = (current: number, ma: number) => {
    return current > ma ? (
      <TrendingUp className="h-4 w-4 text-green-600" />
    ) : (
      <TrendingDown className="h-4 w-4 text-red-600" />
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Stock Scanner</h1>
          <p className="text-lg text-gray-600">Analyze stocks with moving averages and RSI indicators</p>
        </div>

        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Enter Stock Symbols
            </CardTitle>
            <CardDescription>
              Enter stock symbols separated by commas (e.g., AAPL, GOOGL, MSFT)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4">
              <Input
                placeholder="AAPL, GOOGL, MSFT"
                value={symbols}
                onChange={(e) => setSymbols(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && fetchStockData()}
                className="flex-1"
              />
              <Button onClick={fetchStockData} disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  'Analyze Stocks'
                )}
              </Button>
            </div>
            {error && (
              <p className="text-red-600 mt-2 text-sm">{error}</p>
            )}
          </CardContent>
        </Card>

        {stockData.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {stockData.map((stock) => (
              <Card key={stock.symbol} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-xl">{stock.symbol}</CardTitle>
                      <CardDescription>
                        Updated: {new Date(stock.last_updated).toLocaleTimeString()}
                      </CardDescription>
                    </div>
                    <Badge className={getRSIColor(stock.rsi)}>
                      RSI: {stock.rsi} ({getRSILabel(stock.rsi)})
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="text-center">
                      <p className="text-3xl font-bold text-gray-900">
                        ${stock.current_price.toFixed(2)}
                      </p>
                      <p className="text-sm text-gray-500">Current Price</p>
                    </div>

                    <div className="space-y-3">
                      <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-2">
                          {getTrendIcon(stock.current_price, stock.ma_20)}
                          <span className="font-medium">20-Day MA</span>
                        </div>
                        <span className="font-mono">${stock.ma_20.toFixed(2)}</span>
                      </div>

                      <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-2">
                          {getTrendIcon(stock.current_price, stock.ma_50)}
                          <span className="font-medium">50-Day MA</span>
                        </div>
                        <span className="font-mono">${stock.ma_50.toFixed(2)}</span>
                      </div>

                      <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-2">
                          {getTrendIcon(stock.current_price, stock.ma_200)}
                          <span className="font-medium">200-Day MA</span>
                        </div>
                        <span className="font-mono">${stock.ma_200.toFixed(2)}</span>
                      </div>

                      <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
                        <div className="flex items-center gap-2">
                          {getTrendIcon(stock.current_price, stock.vwap)}
                          <span className="font-medium">VWAP (20-Day)</span>
                        </div>
                        <span className="font-mono">${stock.vwap?.toFixed(2) || 'N/A'}</span>
                      </div>
                    </div>

                    <StockChart symbol={stock.symbol} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default App
