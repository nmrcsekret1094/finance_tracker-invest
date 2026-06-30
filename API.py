import requests

def get_price(ticker):
    url=f"https://iss.moex.com/iss/engines/stock/markets/shares/boards/TQBR/securities/{ticker}.json"
    params={
        'iss.meta':'off',
        'iss.only':'marketdata'
    }
    response=requests.get(url,params=params)
    data=response.json()

    columns=data['marketdata']['columns']
    rows=data['marketdata']['data']
    if 'LAST' in columns:
        index=columns.index('LAST')
    else:
        raise 'Цена не найдена'

    return rows[0][index]

def get_exchange_rate():
    url='https://belarusbank.by/api/kursExchange?city=Минск'
    data=requests.get(url).json()
    return data[0]['RUB_in']
