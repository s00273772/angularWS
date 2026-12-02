import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthCustomService } from '../auth/auth-custom.service';
import { HttpInterceptorFn, HttpRequest} from "@angular/common/http";
import { catchError, throwError, switchMap} from 'rxjs';
import { environment } from '../../../environments/environment.development';

//this function will check if a token exists and if so will return a new request
//with the token attached as a bearer token

function withToken(req: HttpRequest<unknown>, token: string | null):
HttpRequest<unknown>{
  return token ? req.clone({setHeaders: {Authorization: `Bearer ${token}`}})
  : req;
}

//Returns true if the URL is one of the auth routes that must not trigger a refresh:
//a 401 from login just means a wrong password,
//and a 401 from refresh would send us round in a loop.
function isAuthPath(url: string): boolean{
  const authPaths = ['/auth/login', '/auth/register', '/auth/refresh', 'auth/logout'];
  return authPaths.some(path => url.startsWith(`${environment.apiUri}${path}`));
}

export const AuthInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const authService = inject(AuthCustomService);

  //const apiUri = `${environment.apiUri}`;

  const jwt = authService.token;

  //  we don't want to attach our token to a request to any other server
  // so we check that the request is to our own api

  if(!req.url.startsWith(environment.apiUri)){
    return next(req)
  }
  return next(withToken(req, authService.token)).pipe(
    catchError((err) => {
      console.log('Request failed' + err.status);

      //Handle missing or invalid JWT (401)
      //This is handled differently if the request was to one of the /auth routes

      if (err.status === 401 && !isAuthPath(req.url)){
        //The access token is expired or missing 
        //Try to get a new one with the refresh token, then send the request again
        return authService.refresh().pipe(
          catchError(() => {
            //the refresh token has expired too, so the user has to log in again
            authService.logout();
            return throwError(() => err);
          }),
          switchMap(newToken => next(withToken(req, newToken)))
        );
      }
      return throwError(() => err);
    })
  );
}
 /* // if so we create a new request with the Bearer token
  // if not we just copy the existing request.

  const authRequest = req.url.startsWith(apiUri) && jwt
  ? req.clone({ setHeaders: {Authorization: `Bearer ${jwt}`}})
  : req;

  return next(authRequest).pipe(
    catchError((err) => {
      console.log('Request failed ' + err.status);

      //Handle missing or invalid JWT (401)

      if (err.status === 401){
        authService.logout(); //Clear any stored tokens
        router.navigate(['/login']); //Redirect to login
      }

      return throwError(() => err);
    })
  );

}
*/