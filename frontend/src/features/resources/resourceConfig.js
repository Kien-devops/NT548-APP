export const resourceConfig = {
 products:{title:'Sản phẩm',id:'id',fields:[['id','Mã sản phẩm','number'],['name','Tên sản phẩm','text'],['category','Danh mục','text'],['price','Giá','number']]},
 orders:{title:'Đơn hàng',id:'order_id',fields:[['order_id','Mã đơn','text'],['customer','Khách hàng','text'],['total','Tổng tiền','number'],['status','Trạng thái','select']]},
 users:{title:'Tài khoản hiện tại',id:'id',fields:[['id','ID','text'],['name','Họ tên','text'],['email','Email','text'],['role','Vai trò','text']]}
};
