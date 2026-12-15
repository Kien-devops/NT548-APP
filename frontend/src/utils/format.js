export const money = value => Number(value).toLocaleString('en-US',{style:'currency',currency:'USD'});
