from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.templating import Jinja2Templates
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from decimal import Decimal, ROUND_HALF_UP
from backend.API import get_price, get_exchange_rate
from backend.database import get_db_connection
import uvicorn

app=FastAPI()

app.mount("/static", StaticFiles(directory="../frontend"), name="static")

templates = Jinja2Templates(directory="../frontend")

class TransactionForm(BaseModel):
    transaction_type: str
    category_name: str
    amount: float
    date: str

class CategoryForm(BaseModel):
    transaction_type: str
    category_name: str

class MoveCategory(BaseModel):
    move_id: int

class PeriodForm(BaseModel):
    start_date: str
    end_date: str

class OperationForm(BaseModel):
    ticker: str
    type:str
    quantity: float
    price: float
    date: str

class UpdateOperationForm(BaseModel):
    quantity: float
    price: float
    date: str

def init_user(user_id):
    query="""
    INSERT INTO categories(user_id,`name`,`type`,color)
    VALUES (%s,%s,%s,%s)
    """
    connection=get_db_connection()
    with connection.cursor() as cursor:
        cursor.execute(query,(user_id,'Разное','income','#6c757d'))
        cursor.execute(query, (user_id, 'Разное', 'expense', '#6c757d'))
        cursor.execute(query, (user_id, 'Акции', 'income', '#800000'))
        cursor.execute(query, (user_id, 'Акции', 'expense', '#800000'))
        connection.commit()
    connection.close()

@app.get("/transactions",response_class=HTMLResponse)
def transactions(request: Request):
    return templates.TemplateResponse(request=request,name='transactions.html',context={'request':request})

@app.get("/categories", response_class=HTMLResponse)
def categories(request: Request):
    return templates.TemplateResponse(request=request,name='categories.html',context={'request':request})

@app.get("/statistics",response_class=HTMLResponse)
def statistics(request: Request):
    return templates.TemplateResponse(request=request, name='statistics.html', context={'request': request})

@app.get("/stocks", response_class=HTMLResponse)
def stocks(request: Request):
    return templates.TemplateResponse(request=request,name='stocks.html',context={'request': request})


@app.get("/api/transactions")
def get_transactions():
    try:
        connection=get_db_connection()
        with connection.cursor() as cursor:
            user_id=1
            query="""
            SELECT t.id, t.amount, t.`date`, c.`name`, c.`type`, c.color 
            FROM transactions t
            JOIN categories c ON t.category_id=c.id
            WHERE t.user_id=%s
            ORDER BY t.id DESC
            """
            cursor.execute(query,(user_id))
            transactions=cursor.fetchall()
        connection.close()

        return transactions
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Ошибка БД: {str(e)}')

@app.post('/api/transactions')
def create_transaction(form_data: TransactionForm):
    try:
        connection=get_db_connection()
        with connection.cursor() as cursor:
            user_id=1

            idcategory_query="""
            SELECT id 
            FROM categories 
            WHERE `name`=%s AND `type`=%s AND user_id=%s 
            LIMIT 1
            """
            cursor.execute(idcategory_query,(form_data.category_name, form_data.transaction_type, user_id))
            idcategory=cursor.fetchone()

            if idcategory:
                id_category=idcategory['id']
            else:
                cursor.execute("""
                            SELECT color FROM categories
                            WHERE user_id=%s AND type=%s AND color IS NOT NULL
                            """, (user_id,form_data.transaction_type))
                used_colors = {row["color"] for row in cursor.fetchall()}

                cursor.execute("SELECT color FROM colors")
                all_colors = [row["color"] for row in cursor.fetchall()]
                free_color = None
                if form_data.transaction_type=='income':
                    for color in all_colors:
                        if color not in used_colors :
                            free_color = color
                            break
                else:
                    all_colors.reverse()
                    for color in all_colors:
                        if color not in used_colors:
                            free_color = color
                            break

                insert_query="""
                INSERT INTO categories(`name`,`type`,color,user_id)
                VALUES (%s,%s,%s,%s) 
                """
                cursor.execute(insert_query,(form_data.category_name,form_data.transaction_type, free_color,user_id))
                id_category=cursor.lastrowid

            query="""
            INSERT INTO transactions (user_id,category_id,amount,date)
            VALUES (%s,%s,%s,%s);
            """
            cursor.execute(query,(user_id, id_category,form_data.amount, form_data.date))
            connection.commit()
        connection.close()
        return {
            "status": "success",
            "message": "Транзакция успешно добавлена!"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка при сохранении: {str(e)}")

@app.put("/api/transactions/{id}")
def update_transaction(id: int, form_data: TransactionForm):
    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            user_id = 1

            cursor.execute("""
                SELECT id FROM categories
                WHERE type=%s AND name=%s AND user_id=%s
                LIMIT 1
            """, (form_data.transaction_type, form_data.category_name, user_id))

            category = cursor.fetchone()

            if category:
                category_id = category['id']
            else:
                cursor.execute("""
                                            SELECT color FROM categories
                                            WHERE user_id=%s AND type=%s AND color IS NOT NULL
                                            """, (user_id, form_data.transaction_type))
                used_colors = {row["color"] for row in cursor.fetchall()}

                cursor.execute("SELECT color FROM colors")
                all_colors = [row["color"] for row in cursor.fetchall()]
                free_color = None
                if form_data.transaction_type == 'income':
                    for color in all_colors:
                        if color not in used_colors:
                            free_color = color
                            break
                else:
                    all_colors.reverse()
                    for color in all_colors:
                        if color not in used_colors:
                            free_color = color
                            break


                cursor.execute("""
                    INSERT INTO categories (`type`, `name`, user_id,color)
                    VALUES (%s,%s,%s,%s)
                """, (form_data.transaction_type, form_data.category_name, user_id, free_color))

                category_id = cursor.lastrowid

            cursor.execute("""
                UPDATE transactions
                SET category_id=%s,
                    amount=%s,
                    date=%s
                WHERE id=%s
            """, (category_id,form_data.amount,form_data.date,id))

            connection.commit()

            cursor.execute("""
                SELECT t.id, c.type, c.name, t.amount, t.date, c.color
                FROM transactions t
                JOIN categories c ON t.category_id=c.id
                WHERE t.id=%s
                LIMIT 1
            """, (id))

            result = cursor.fetchone()

        connection.close()
        return result

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка при обновлении: {str(e)}")

@app.delete("/api/transactions/{id}")
def delete_transaction(id: int):
    try:
        connection=get_db_connection()
        with connection.cursor() as cursor:
            user_id=1
            query="""
            DELETE FROM transactions
            WHERE id=%s
            """
            cursor.execute(query,(id))
            connection.commit()
        connection.close()
        return {'status':'success'}

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка при удалении: {str(e)}")

@app.get("/api/categories")
def get_categories():

    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            user_id = 1
            query = """
            SELECT c.id, c.`type`, c.`name`, c.color
            FROM categories c
            WHERE user_id=%s
            ORDER BY c.type DESC
            """
            cursor.execute(query, (user_id))
            categories = cursor.fetchall()
        connection.close()
        return categories
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Ошибка БД {str(e)}')


@app.put("/api/categories/{id}")
def update_category(id: int, category_data: CategoryForm):
    try:
        connection=get_db_connection()
        with connection.cursor() as cursor:
            user_id=1
            idcategory_query="""
            SELECT id
            FROM categories
            WHERE user_id=%s AND `type`=%s AND `name`=%s AND id!=%s
            LIMIT 1
            """
            cursor.execute(idcategory_query,(user_id,category_data.transaction_type,category_data.category_name,id))
            category=cursor.fetchone()

            if category:
                raise HTTPException(status_code=400, detail='Такая категория уже существует')
            else:
                find_query = """
                            SELECT `name`
                            FROM categories
                            WHERE id=%s
                            LIMIT 1
                            """
                cursor.execute(find_query, (id))
                category = cursor.fetchone()['name']

                if category == 'Разное' or category=='Акции':
                    raise HTTPException(status_code=400, detail='Нельзя изменить название базовой категории')
                else:
                    update_query = """
                                UPDATE categories
                                SET `type`=%s,
                                    `name`=%s
                                WHERE id=%s
                                """
                    cursor.execute(update_query,
                                   (category_data.transaction_type, category_data.category_name, id))
                    connection.commit()

                find_query="""
                SELECT id,`type`,`name`,color
                FROM categories 
                WHERE id=%s
                """
                cursor.execute(find_query,(id))
                category=cursor.fetchone()
        connection.close()
        return category

    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Ошибка при одновлении {str(e)}')

@app.delete("/api/categories/{id}")
def delete_category(id: int):
    try:
        connection=get_db_connection()
        with connection.cursor() as cursor:
            find_query="""
            SELECT `name`
            FROM categories
            WHERE id=%s
            LIMIT 1
            """
            cursor.execute(find_query,(id))
            category=cursor.fetchone()['name']

            if category=='Разное' or category=='Акции':
                raise HTTPException(status_code=400, detail='Базовая категория не может быть удалена')
            query="""
            DELETE FROM categories
            WHERE id=%s
            """
            cursor.execute(query,(id))
            connection.commit()
        connection.close()
        return {'status':'success'}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Ошибка при удалении {str(e)}')

@app.get("/api/categories/{id}/count")
def count_transactions(id: int):
    connection = get_db_connection()
    with connection.cursor() as cursor:
        query = """
        SELECT COUNT(*) as cnt
        FROM transactions
        WHERE category_id=%s
        """
        cursor.execute(query, (id))
        result = cursor.fetchone()
    connection.close()
    return result

@app.post("/api/categories/{id}/move")
def delete_move_category(id: int, data: MoveCategory):
    try:
        move_id=data.move_id
        connection = get_db_connection()
        with connection.cursor() as cursor:
            find_query="""
            SELECT name 
            FROM categories
            WHERE id=%s
            """
            cursor.execute(find_query, (id))
            category = cursor.fetchone()
       
            if category['name'] == 'Разное' or category['name']=='Акции':
                raise HTTPException(400, 'Базовая категория не может быть удалена')
            update_query="""
                UPDATE transactions
                SET category_id=%s
                WHERE category_id=%s
            """
            cursor.execute(update_query, (move_id, id))

            delete_query="""
                DELETE FROM categories 
                WHERE id=%s
            """
            cursor.execute(delete_query, (id))

            connection.commit()
        connection.close()
        return {'status': 'success'}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Ошибка при удалении с переносом {str(e)}')

@app.get("/api/statistics")
def get_statistics(start_date: str, end_date: str):
    try:
        statistics={}
        connection=get_db_connection()
        with connection.cursor() as cursor:
            user_id=1
            transaction_query="""
            SELECT COALESCE(SUM(t.amount),0) AS total
            FROM transactions t
            JOIN categories c ON t.category_id = c.id
            WHERE t.user_id = %s AND c.`type` = %s AND t.`date` BETWEEN %s AND %s
            """
            cursor.execute(transaction_query,(user_id,'income',start_date,end_date))
            incomes=cursor.fetchone()['total']
            statistics.update({'income': incomes})

            cursor.execute(transaction_query, (user_id, 'expense',start_date,end_date))
            expenses = cursor.fetchone()['total']
            statistics.update({'expense':expenses})

            result=incomes-expenses
            statistics.update({'result': result})

            categories_query="""
            SELECT c.`name`, c.color, SUM(t.amount) AS total
            FROM transactions t
            JOIN categories c ON t.category_id=c.id
            WHERE t.user_id=%s AND c.`type`=%s AND t.`date` BETWEEN %s AND %s
            GROUP BY c.id
            """
            cursor.execute(categories_query,(user_id,'income',start_date,end_date))
            income_categories=cursor.fetchall()
            statistics['income_categories']=income_categories

            cursor.execute(categories_query, (user_id, 'expense', start_date, end_date))
            expense_categories = cursor.fetchall()
            statistics['expense_categories'] = expense_categories
        connection.close()
        return statistics
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Ошибка при получении статистики {str(e)}')

@app.get("/api/stocks")
def get_stocks():
    try:
        result={}
        connection=get_db_connection()
        with connection.cursor() as cursor:
            user_id=1
            operations_query="""
            SELECT id,`type`,price,quantity, `date`
            FROM stock_operations
            WHERE user_id=%s AND ticker=%s
            ORDER BY `date` DESC 
            """
            stocks_query="""
            SELECT DISTINCT ticker
            FROM stock_operations
            WHERE user_id=%s
            """
            cursor.execute(stocks_query,(user_id))
            stocks=cursor.fetchall()
            tickers=[row['ticker'] for row in stocks]

            total_quantity_query="""
            SELECT COALESCE(SUM(quantity),0) AS total
            FROM stock_operations
            WHERE user_id=%s AND ticker=%s
            """

            avg_quantity_query = """
                        SELECT COALESCE(SUM(quantity),0) AS total
                        FROM stock_operations
                        WHERE user_id=%s AND ticker=%s AND `type`=%s
                        """

            avg_query = """
                            SELECT SUM(price*quantity) AS total
                            FROM stock_operations
                            WHERE user_id=%s AND ticker=%s AND `type`=%s
                            """
            for ticker in tickers:
                cursor.execute(operations_query,(user_id,ticker))
                operations=cursor.fetchall()
                price = Decimal(get_price(ticker)).quantize(Decimal('.00'),rounding=ROUND_HALF_UP)

                cursor.execute(total_quantity_query,(user_id,ticker))
                total_quantity=cursor.fetchone()['total']


                total_value=total_quantity*Decimal(str(price))

                cursor.execute(avg_query,(user_id,ticker,'buy'))
                value=cursor.fetchone()['total']
                cursor.execute(avg_quantity_query, (user_id, ticker, 'buy'))
                avg_quantity=cursor.fetchone()['total']
                avg_price=Decimal(value/avg_quantity).quantize(Decimal('.00'),rounding=ROUND_HALF_UP)

                profit_loss=(price-avg_price)*total_quantity
                if total_quantity != 0:
                    profit_loss_percent = Decimal((price - avg_price)/avg_price*100).quantize(Decimal('.0'),rounding=ROUND_HALF_UP)
                else:
                    profit_loss_percent =0
                result[ticker] = {
                    'operations': operations,
                    'price': price,
                    'total_quantity': total_quantity,
                    'total_value': total_value,
                    'avg_price': avg_price,
                    'profit_loss': profit_loss,
                    'profit_loss_percent': profit_loss_percent
                }
        connection.close()
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Ошибка при обновлении акций {str(e)}')

@app.get('/api/tickers')
def get_tickers():
    try:
        connection=get_db_connection()
        with connection.cursor() as cursor:
            query="""
            SELECT ticker 
            FROM stocks
            ORDER BY ticker
            """
            cursor.execute(query)
            rows=cursor.fetchall()
            tickers=[row['ticker'] for row in rows]
        connection.close()
        return tickers
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Ошибка при получении тикеров {str(e)}')

@app.post('/api/stocks')
def create_operation(data: OperationForm):
    try:
        connection=get_db_connection()
        with connection.cursor() as cursor:
            user_id=1
            total_quantity_query = """
                        SELECT COALESCE(SUM(quantity),0) AS total
                        FROM stock_operations
                        WHERE user_id=%s AND ticker=%s
                        """
            cursor.execute(total_quantity_query,(user_id,data.ticker))
            total_quantity=cursor.fetchone()['total']
            if total_quantity<data.quantity and data.type=='sell':
                raise HTTPException(status_code=400,detail='Недостаточно акций для продажи')

            category_query="""
            SELECT id
            FROM categories
            WHERE user_id=%s AND `name`=%s AND `type`=%s
            LIMIT 1
            """
            cursor.execute(category_query,(user_id,'Акции','expense' if data.type=='buy' else 'income'))
            category_id=cursor.fetchone()['id']
            trans_query="""
            INSERT INTO transactions(user_id,category_id,amount,`date`)
            VALUES (%s,%s,%s,%s)
            """
            cursor.execute(trans_query,(user_id,category_id,(data.price*data.quantity)*float(get_exchange_rate())/100,data.date))

            transaction_id=cursor.lastrowid

            query="""
            INSERT INTO stock_operations(user_id,ticker,transaction_id,`type`,quantity,price,`date`)
            VALUES (%s,%s,%s,%s,%s,%s,%s)
            """
            cursor.execute(query,(user_id,data.ticker,transaction_id,data.type,data.quantity if data.type=='buy' else -data.quantity,data.price,data.date))
            connection.commit()
        connection.close()
        return {'status':'success'}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Ошибка при добавлении операции {str(e)}')

@app.put('/api/stocks/{id}')
def update_operation(id:int, data: UpdateOperationForm):
    try:
        connection=get_db_connection()
        with connection.cursor() as cursor:
            find_id_query = """
                        SELECT transaction_id,`type`
                        FROM stock_operations
                        WHERE id=%s
                        LIMIT 1
                        """
            cursor.execute(find_id_query, (id))
            info=cursor.fetchone()
            transaction_id = info['transaction_id']

            if (data.quantity > 0 and info['type']=='sell') or (data.quantity < 0 and info['type']=='buy'):
                quantity=-data.quantity
            else:
                quantity=data.quantity
            query="""
            UPDATE stock_operations
            SET quantity=%s,
                price=%s,
                date=%s
            WHERE id=%s
            """
            cursor.execute(query,(quantity,data.price,data.date,id))

            update_trans_query="""
            UPDATE transactions
            SET amount=%s
            WHERE id=%s
            """
            cursor.execute(update_trans_query,(data.quantity*data.price*float(get_exchange_rate())/100,transaction_id))
            connection.commit()
            find_query="""
            SELECT * 
            FROM stock_operations
            WHERE id=%s
            LIMIT 1
            """
            cursor.execute(find_query,(id))
            operation=cursor.fetchone()
        connection.close()
        return operation
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Ошибка при редактировании операции {str(e)}')

@app.delete('/api/stocks/{id}')
def delete_operation(id:int):
    try:
        connection=get_db_connection()
        with connection.cursor() as cursor:

            info_query="""
            SELECT user_id,ticker,quantity,`type`
            FROM stock_operations
            WHERE id=%s
            LIMIT 1
            """
            cursor.execute(info_query,(id))
            info=cursor.fetchone()

            quantity_query = """
                                                SELECT COALESCE(SUM(quantity),0) AS total
                                                FROM stock_operations
                                                WHERE user_id=%s AND ticker=%s AND `type`=%s
                                                """
            cursor.execute(quantity_query, (info['user_id'], info['ticker'],'buy'))
            buy_quantity = cursor.fetchone()['total']
            cursor.execute(quantity_query, (info['user_id'], info['ticker'],'sell'))
            sell_quantity = cursor.fetchone()['total']

            if buy_quantity-info['quantity']<abs(sell_quantity) and info['type']=='buy':
                raise HTTPException(status_code=400, detail='При удалении количество проданных акций будет больше числа купленных')

            find_id_query = """
                                    SELECT transaction_id
                                    FROM stock_operations
                                    WHERE id=%s
                                    LIMIT 1
                                    """
            cursor.execute(find_id_query, (id))
            transaction_id = cursor.fetchone()['transaction_id']

            delete_trans_query="""
            DELETE FROM transactions
            WHERE id=%s
            """
            cursor.execute(delete_trans_query,(transaction_id))
            query="""
            DELETE FROM stock_operations
            WHERE id=%s
            """
            cursor.execute(query,(id))
            connection.commit()
        connection.close()
        return {'status':'success'}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'Ошибка при удалении операции {str(e)}')

if __name__=="__main__":
    uvicorn.run("main:app",host="127.0.0.1",port=8000,reload=True)

