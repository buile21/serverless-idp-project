import json
import boto3
from decimal import Decimal

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('UserBudgets')

def lambda_handler(event, context):
    try:
        # Lấy Email từ Token
        authorizer = event.get('requestContext', {}).get('authorizer', {})
        claims = authorizer.get('claims') if authorizer else {}
        user_email = claims.get('email', 'unknown_user')

        # Đọc body
        body = json.loads(event.get('body', '{}'))
        budget = body.get('monthlyBudget', 0)
        
        # Boto3 cần ép về Decimal
        if budget is not None:
            budget = Decimal(str(budget))

        # Lưu vào DB
        table.put_item(
            Item={
                'userEmail': user_email,
                'monthlyBudget': budget
            }
        )
        
        return {
            'statusCode': 200,
            'headers': {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Credentials': True
            },
            'body': json.dumps({'message': 'Cập nhật ngân sách thành công'})
        }
    except Exception as e:
        print(f"Error: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {'Access-Control-Allow-Origin': '*'},
            'body': json.dumps({'error': str(e)})
        }
