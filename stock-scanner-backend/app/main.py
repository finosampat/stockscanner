from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import yfinance as yf
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

app = FastAPI(title="Stock Scanner API", description="API for stock technical analysis")

# Disable CORS. Do not remove this for full-stack development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)

class StockRequest(BaseModel):
    symbols: List[str]

class StockData(BaseModel):
    symbol: str
    current_price: float
    ma_20: float
    ma_50: float
    ma_200: float
    rsi: float
    vwap: float
    last_updated: str

class HistoricalDataPoint(BaseModel):
    date: str
    price: float
    ma_50: Optional[float] = None
    ma_200: Optional[float] = None

class HistoricalData(BaseModel):
    symbol: str
    data: List[HistoricalDataPoint]

def calculate_rsi(prices: pd.Series, period: int = 14) -> float:
    """Calculate RSI (Relative Strength Index)"""
    delta = prices.diff().dropna()
    
    delta_values = delta.values
    gains = pd.Series(np.where(delta_values > 0, delta_values, 0), index=delta.index)
    losses = pd.Series(np.where(delta_values < 0, -delta_values, 0), index=delta.index)
    
    avg_gain = gains.rolling(window=period).mean()
    avg_loss = losses.rolling(window=period).mean()
    
    rs = avg_gain / avg_loss.replace(0, np.inf)
    rsi = 100 - (100 / (1 + rs))
    
    last_rsi = rsi.iloc[-1]
    return float(last_rsi) if not pd.isna(last_rsi) else 50.0

def calculate_vwap(hist: pd.DataFrame, period: int = 20) -> float:
    """Calculate VWAP (Volume Weighted Average Price) for the specified period"""
    if len(hist) < period:
        period = len(hist)
    
    recent_data = hist.tail(period)
    
    typical_price = (recent_data['High'] + recent_data['Low'] + recent_data['Close']) / 3
    
    volume_price = typical_price * recent_data['Volume']
    total_volume_price = volume_price.sum()
    total_volume = recent_data['Volume'].sum()
    
    if total_volume == 0:
        return float(recent_data['Close'].iloc[-1])
    
    vwap = total_volume_price / total_volume
    return float(vwap)

def get_stock_data(symbol: str) -> Dict[str, Any]:
    """Fetch stock data and calculate technical indicators"""
    try:
        ticker = yf.Ticker(symbol)
        hist = ticker.history(period="1y")
        
        if hist.empty:
            raise ValueError(f"No data found for symbol {symbol}")
        
        current_price = float(hist['Close'].iloc[-1])
        
        ma_20 = float(hist['Close'].rolling(window=20).mean().iloc[-1]) if len(hist) >= 20 else current_price
        ma_50 = float(hist['Close'].rolling(window=50).mean().iloc[-1]) if len(hist) >= 50 else current_price
        ma_200 = float(hist['Close'].rolling(window=200).mean().iloc[-1]) if len(hist) >= 200 else current_price
        
        rsi = calculate_rsi(hist['Close'])
        vwap = calculate_vwap(hist)
        
        return {
            "symbol": symbol.upper(),
            "current_price": round(current_price, 2),
            "ma_20": round(ma_20, 2),
            "ma_50": round(ma_50, 2),
            "ma_200": round(ma_200, 2),
            "rsi": round(rsi, 2),
            "vwap": round(vwap, 2),
            "last_updated": datetime.now().isoformat()
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error fetching data for {symbol}: {str(e)}")

@app.get("/healthz")
async def healthz():
    return {"status": "ok"}

@app.post("/api/stocks", response_model=List[StockData])
async def get_stocks_data(request: StockRequest):
    """Get stock data with technical indicators for multiple symbols"""
    if not request.symbols:
        raise HTTPException(status_code=400, detail="No symbols provided")
    
    results = []
    for symbol in request.symbols:
        try:
            stock_data = get_stock_data(symbol.strip().upper())
            results.append(StockData(**stock_data))
        except HTTPException:
            continue
    
    if not results:
        raise HTTPException(status_code=400, detail="No valid stock data found for provided symbols")
    
    return results

@app.get("/api/stock/{symbol}", response_model=StockData)
async def get_single_stock(symbol: str):
    """Get stock data with technical indicators for a single symbol"""
    stock_data = get_stock_data(symbol.strip().upper())
    return StockData(**stock_data)

@app.get("/api/stock/{symbol}/history", response_model=HistoricalData)
async def get_stock_history(symbol: str, period: str = "1y"):
    """Get historical price data for a stock symbol with moving averages"""
    try:
        ticker = yf.Ticker(symbol.strip().upper())
        hist = ticker.history(period=period)
        
        if hist.empty:
            raise HTTPException(status_code=400, detail=f"No historical data found for symbol {symbol}")
        
        hist['MA_50'] = hist['Close'].rolling(window=50).mean()
        hist['MA_200'] = hist['Close'].rolling(window=200).mean()
        
        historical_data = []
        for date, row in hist.iterrows():
            ma_50 = round(float(row['MA_50']), 2) if not pd.isna(row['MA_50']) else None
            ma_200 = round(float(row['MA_200']), 2) if not pd.isna(row['MA_200']) else None
            
            historical_data.append(HistoricalDataPoint(
                date=date.strftime("%Y-%m-%d"),
                price=round(float(row['Close']), 2),
                ma_50=ma_50,
                ma_200=ma_200
            ))
        
        return HistoricalData(
            symbol=symbol.upper(),
            data=historical_data
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error fetching historical data for {symbol}: {str(e)}")
