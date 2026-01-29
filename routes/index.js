module.exports = (app)=>{
    app.use('/api/v1/globaltime', require('./userRoutes'))
    // app.use('/api/v1/globaltime', require('./matrixRoute'))
    // app.use('/api/v1/globaltime', require('./incomeRoutes'))

}