import type {Request, Response, NextFunction} from "express"

type AsyncHandler = (
    req: Request,
    res: Response,
    next: NextFunction
) => Promise<any>

export default (asyncFunction: AsyncHandler) =>{
    return (req: Request,res: Response,next: NextFunction) => asyncFunction(req, res,next).catch((err) => next(err))
}