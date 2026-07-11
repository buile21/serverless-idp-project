import json
import boto3
from decimal import Decimal

# Helper để parse kiểu Decimal từ DynamoDB ra float cho frontend
class DecimalEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, Decimal): return float(obj)
        return super(DecimalEncoder, self).default(obj)

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('UserBudgets')

def lambda_handler(event, context):
    try:
        # Lấy Email từ Token
        authorizer = event.get('requestContext', {}).get('authorizer', {})
        claims = authorizer.get('claims') if authorizer else {}
        user_email = claims.get('email', 'unknown_user')

        # Đọc DB
        response = table.get_item(Key={'userEmail': user_email})
        
        # Mặc định ngân sách là 0 nếu chưa cài đặt
        budget = response.get('Item', {}).get('monthlyBudget', 0)
        
        return {
            'statusCode': 200,
            'headers': {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Credentials': True
            },
            'body': json.dumps({'monthlyBudget': budget}, cls=DecimalEncoder)
        }
    except Exception as e:
        print(f"Error: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {'Access-Control-Allow-Origin': '*'},
            'body': json.dumps({'error': str(e)})
        }
