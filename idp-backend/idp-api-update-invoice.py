import json
import boto3
from boto3.dynamodb.conditions import Attr
import os
from decimal import Decimal

# Bảng đã được cập nhật đúng với tên bạn cung cấp
dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('InvoicesData') 

def lambda_handler(event, context):
    try:
        # Lấy Email từ Token
        authorizer = event.get('requestContext', {}).get('authorizer', {})
        claims = authorizer.get('claims') if authorizer else {}
        user_email = claims.get('email', 'unknown_user')

        # Lấy invoice_id từ path parameters hoặc body
        path_parameters = event.get('pathParameters', {})
        body = json.loads(event.get('body', '{}'))
        
        invoice_id = body.get('id') or (path_parameters.get('id') if path_parameters else None)
        
        if not invoice_id:
            return {
                'statusCode': 400,
                'headers': {'Access-Control-Allow-Origin': '*'},
                'body': json.dumps({'error': 'Thiếu ID hóa đơn (invoice_id)'})
            }
            
        # Dữ liệu người dùng sửa từ Frontend
        vendor_name = body.get('VendorName')
        invoice_date = body.get('InvoiceDate')
        total_amount = body.get('TotalAmount')
        tax_id = body.get('TaxID')
        category = body.get('Category')
        
        # Boto3 không hỗ trợ kiểu float, nên phải ép về Decimal an toàn
        if total_amount is not None:
            total_amount = Decimal(str(total_amount))
            
        # Cập nhật DynamoDB
        # Vì dữ liệu của bạn nằm trong object 'extracted_data', nên ta phải update trực tiếp vào các key bên trong đó
        response = table.update_item(
            Key={
                'documentId': invoice_id  # Bảng của bạn dùng documentId làm khóa chính
            },
            # Dùng #dt (ExpressionAttributeNames) để tránh xung đột từ khóa 'date' trong DynamoDB
            UpdateExpression="set extracted_data.vendor_name = :v, extracted_data.#dt = :d, extracted_data.total_amount = :a, extracted_data.tax_id = :t, extracted_data.category = :c",
            ExpressionAttributeNames={
                '#dt': 'date'
            },
            ExpressionAttributeValues={
                ':v': vendor_name,
                ':d': invoice_date,
                ':a': total_amount,
                ':t': tax_id,
                ':c': category
            },
            ReturnValues="UPDATED_NEW"
        )
        
        return {
            'statusCode': 200,
            'headers': {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Credentials': True
            },
            'body': json.dumps({
                'message': 'Cập nhật thành công',
            })
        }
        
    except Exception as e:
        print(f"Error: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {'Access-Control-Allow-Origin': '*'},
            'body': json.dumps({'error': str(e)})
        }
